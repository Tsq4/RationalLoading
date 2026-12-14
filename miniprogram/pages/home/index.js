const examples = require('../../data/examples')

Page({
  data: { count: examples.length, examples },
  list() {
    wx.switchTab({ url: '/pages/list/index' })
  }
})
