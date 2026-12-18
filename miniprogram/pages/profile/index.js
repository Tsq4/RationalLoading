const store = require('../../utils/wishes')
const drafts = require('../../utils/drafts')
const { summarize } = require('../../utils/summary')

Page({
  onShow() {
    this.setData({
      rows: drafts.all(),
      mode: store.mode(),
      server: store.server(),
      demo: store.isDemo()
    })
    return this.refresh()
  },

  async refresh() {
    // 防止切换清单后，较慢的旧请求覆盖当前统计。
    this.version = (this.version || 0) + 1
    const version = this.version
    this.setData({ loading: true, summary: null, error: '' })
    try {
      const wishes = await store.request('GET')
      if (version === this.version) {
        this.setData({ summary: summarize(wishes) })
      }
    } catch (error) {
      if (version === this.version) {
        this.setData({ error: error.message })
      }
    } finally {
      if (version === this.version) {
        this.setData({ loading: false })
      }
    }
  },

  toggleDemo() {
    try {
      store.toggleDemo()
      return this.onShow()
    } catch (error) {
      wx.showToast({ title: '无法切换，请检查本机存储', icon: 'none' })
    }
  },

  toggle() {
    store.toggle()
    return this.onShow()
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
