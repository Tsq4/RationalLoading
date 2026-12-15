const store = require('../../utils/wishes')
const { decorate } = require('../../utils/format')

Page({
  data: {
    wish: null,
    editing: false,
    busy: false
  },

  async onLoad(options = {}) {
    this.setData({
      wish: null,
      loading: true,
      error: '',
      mode: store.mode()
    })
    try {
      if (!/^[1-9][0-9]*$/.test(options.id)) {
        throw Error('未找到这条心愿')
      }
      const item = await store.request('GET', options.id)
      this.setData({ wish: decorate(item) })
    } catch (e) {
      this.setData({ error: e.message })
    } finally {
      this.setData({ loading: false })
    }
  },

  edit() {
    const w = this.data.wish
    this.setData({
      editing: !this.data.editing,
      error: '',
      form: {
        name: w.name,
        price: w.amount,
        reason: w.reason
      }
    })
  },

  input(e) {
    this.setData({
      form: {
        ...this.data.form,
        [e.currentTarget.dataset.key]: e.detail.value
      }
    })
  },

  async save() {
    if (this.data.busy) {
      return
    }
    this.setData({ busy: true, error: '' })
    try {
      const item = await store.request(
        'PATCH',
        this.data.wish.id,
        store.fields(this.data.form)
      )
      this.setData({ wish: decorate(item), editing: false })
    } catch (e) {
      this.setData({ error: e.message })
    } finally {
      this.setData({ busy: false })
    }
  },

  backToList() {
    wx.switchTab({ url: '/pages/list/index' })
  }
})
