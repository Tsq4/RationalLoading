const examples = require('../../data/examples')

Page({
  data: { wish: null },
  onLoad(options = {}) {
    // 页面参数通常是字符串。按完整编号查找，避免把 1abc 误认成 1。
    const wish = examples.find(item => String(item.id) === String(options.id))
    this.setData({ wish: wish || null })
  },
  backToList() {
    wx.switchTab({ url: '/pages/list/index' })
  }
})
