const store = require('../../utils/wishes')
const { decorate } = require('../../utils/format')

Page({
  data: {
    filters: ['全部', '冷静中', '待决定', '已购买', '已放弃'],
    filter: 0,
    rows: []
  },

  async onShow() {
    const app = getApp()
    if (app.showAllWishes || this.data.mode !== store.mode()) {
      this.setData({ filter: 0 })
      app.showAllWishes = false
    }
    const token = (this.token = (this.token || 0) + 1)
    this.setData({
      mode: store.mode(),
      error: '',
      loading: true,
      rows: []
    })
    try {
      const data = await store.request('GET')
      if (token !== this.token) {
        return
      }
      this.items = data.map((w) => decorate(w))
      this.refresh()
    } catch (e) {
      if (token === this.token) {
        this.setData({ error: e.message })
      }
    } finally {
      if (token === this.token) {
        this.setData({ loading: false })
      }
    }
  },

  refresh() {
    const { filter, filters } = this.data
    this.setData({
      rows: this.items.filter(
        (w) => !filter || w.statusName === filters[filter]
      )
    })
  },

  select(e) {
    this.setData({ filter: Number(e.detail.value) })
    this.refresh()
  },

  open(e) {
    wx.navigateTo({
      url: '/pages/detail/index?id=' + e.currentTarget.dataset.id
    })
  }
})
