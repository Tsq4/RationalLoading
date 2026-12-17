const store = require('../../utils/wishes')
const { bjDate } = require('../../utils/format')
const { compare, labels } = require('../../utils/reviews')

function stamp(value) {
  return bjDate(value).replace('T', ' ')
}

Page({
  data: {
    levels: [1, 2, 3, 4, 5],
    rows: [],
    stage: '',
    stars: 0,
    busy: false,
    loading: false,
    error: ''
  },

  onLoad(options = {}) {
    this.id = options.id
  },

  onShow() {
    return this.load()
  },

  async load() {
    if (this.data.busy || this.data.loading) {
      return
    }
    this.setData({ loading: true, error: '', rows: [], stage: '', stars: 0 })
    try {
      if (!/^[1-9][0-9]*$/.test(this.id)) {
        throw Error('心愿编号无效，请返回清单重新打开。')
      }
      const wish = await store.request('GET', this.id)
      if (wish.status !== 'bought') {
        throw Error('只有已购买的商品才能评价。')
      }
      this.showWish(wish)
    } catch (error) {
      this.setData({ error: error.message })
    } finally {
      this.setData({ loading: false })
    }
  },

  showWish(wish) {
    const rows = wish.reviews.map((item) => ({
      ...item,
      label: labels[item.stage],
      due: stamp(item.due_at),
      rated: item.rated_at ? stamp(item.rated_at) : ''
    }))
    this.setData({
      name: wish.name,
      mode: store.mode(),
      bought: stamp(wish.bought_at),
      rows,
      comparison: compare(rows),
      stage: '',
      stars: 0
    })
  },

  pick(e) {
    const { stage, value } = e.currentTarget.dataset
    const item = this.data.rows.find((row) => row.stage === stage)
    if (this.data.busy || !item?.available || item.stars) {
      return
    }
    const stars = Number(value)
    if (Number.isInteger(stars) && stars >= 1 && stars <= 5) {
      this.setData({ stage, stars, error: '' })
    }
  },

  async submit() {
    const { stage, stars, busy } = this.data
    if (busy || !stage || !stars) {
      return
    }
    this.setData({ busy: true, error: '' })
    try {
      const wish = await store.request(
        'POST',
        this.id,
        { stage, stars },
        'reviews'
      )
      this.showWish(wish)
      wx.showToast({ title: '已保存评价' })
    } catch (error) {
      this.setData({ error: error.message })
    } finally {
      this.setData({ busy: false })
    }
  }
})
