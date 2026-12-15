const store = require('../../utils/wishes')
const drafts = require('../../utils/drafts')

Page({
  onShow() {
    this.setData({
      rows: drafts.all(),
      mode: store.mode(),
      server: store.server()
    })
  },

  toggle() {
    store.toggle()
    this.onShow()
  },

  edit(e) {
    getApp().selectedDraft = e.currentTarget.dataset.id
    wx.switchTab({ url: '/pages/home/index' })
  },

  remove(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({
      title: '删除这条草稿？',
      content: '删除后无法恢复。',
      success: (r) => {
        if (r.confirm) {
          drafts.remove(id)
          this.onShow()
        }
      }
    })
  }
})
