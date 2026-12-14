const examples = require('../../data/examples')

Page({
  data: { rows: examples },
  open(event) {
    const id = event.currentTarget.dataset.id
    wx.navigateTo({ url: '/pages/detail/index?id=' + id })
  }
})
